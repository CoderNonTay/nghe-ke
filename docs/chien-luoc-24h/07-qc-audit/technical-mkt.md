# BIÊN BẢN KIỂM TOÁN KỸ THUẬT ĐỘC LẬP (`qc-technical`) — KHỐI `05-marketing-release` (VÒNG 1)

- **Người kiểm toán**: `qc-technical` (Adversarial Technical, Codebase & ML Integrity Verifier — CPU-only, Read-Only trên mã nguồn)
- **Ngày kiểm toán**: 29/11/2026 (bàn giao cho `@qc-lead` theo yêu cầu `#111`)
- **Đối tượng kiểm toán (3 tệp chốt v2.0 của `05-marketing-release`)**:
  1. `docs/chien-luoc-24h/05-marketing-release/ke-hoach-marketing-va-release.md` (315 dòng)
  2. `docs/chien-luoc-24h/05-marketing-release/lich-trinh-va-kich-ban-viral.md` (397 dòng)
  3. `docs/chien-luoc-24h/05-marketing-release/bang-cham-cheo-mkt.md` (89 dòng)
- **Nguồn đối chứng thực tế (xác minh trực tiếp bằng script Node/regex trên CPU)**:
  - Mã nguồn thật: `apps/web/src/app/*`, `apps/web/src/lib/public-api.ts`, `apps/mobile/src/features/share/{ShareCardModal,ReferralInviteCard}.tsx`, `apps/api/src/common/db.tokens.ts`, `apps/api/src/modules/feed/feed.controller.ts`, `apps/api/src/modules/stories/story-read.{controller,service}.ts`, `packages/shared/src/{business-rules,provinces}.ts`, `docs/06-thiet-ke-co-so-du-lieu-va-api.md`, `workers/tts/{TRAINING-LOG.md,src/evaluate_tts.py}`.
  - Đối chiếu chéo chuẩn TCO đã đạt **QC PASS** của `01-pmo` v2.1 (`#103`: `master-plan-va-toi-uu-chi-phi.md`), `02-product-ba-bo` (`#95`) và hợp đồng kỹ thuật `03-tech-dev` (`kien-truc-he-thong-va-luong-du-lieu.md`).

---

## 1. Kết Luận Nhanh & Bảng Điểm Độc Lập (`qc-technical`: 5/6 Tiêu Chí = 85 Điểm)

| Tiêu chí (`rubric-cham-cheo.md`) | Tối đa | Ngưỡng 65% | Điểm `qc-technical` | Đánh giá ngắn gọn |
| :--- | :-: | :-: | :-: | :--- |
| **TC-1. Giá trị Kinh doanh (Business Value)** | 20 | ≥ 13,0 | **19** | Phễu Đảo Ngược trung thực (tách New/Returning MAU, CTR `0,35%`, QR `4%`), chứng minh toán học khóa cứng `0đ` Paid Reader UA (`42,4–84,9 năm` payback), van 3 sóng bảo vệ Chế độ Bóng & quỹ giờ Founder `13,25–14,25h/tuần ≤ 15h`. |
| **TC-2. Hiệu quả Chi phí (Cost Efficiency)** | 20 | ≥ 13,0 | **17** | Ngân sách cơ sở siêu gọn `3,75tr`/6T (`CAC 559đ/cài`), 0đ công cụ/Paid UA, Đợt 2 có cổng điều kiện, khớp 100% PA-A (`19,68tr`), PA-B (`16,77tr`) và 20k MAU (`2.712k/3.106k`); **trừ 3đ do trần MKT 6T ghi `4,70tr` (`2,50 + 2,20tr` chưa tách chi tiết) mâu thuẫn `+400k` với `01-pmo` v2.1 QC-PASS PA-C (`4,30tr`) (`QC-MKT-01`)**. |
| **TC-3. Độ chặt chẽ Kỹ thuật (Technical Rigor)** | 20 | ≥ 13,0 | **18** | Độ chính xác định lượng xuất sắc: **8/8 kịch bản viral khớp 100%** âm tiết/nghỉ/thời lượng/`0` chữ số thô (`evaluate_tts.py:L166`), **6/6 độ dài ký tự ASO khớp 100%**, **34/34 tỉnh khớp 100%**, **10/10 `file:line` Web/Mobile khớp**, xác minh `GET /feed?tab=trending` & `GET /places/:provinceCode/stories` thật sự sẵn dùng 0-migration; trừ 2đ cho sai đường dẫn `db.tokens.ts` (`QC-MKT-02`), lệch tên endpoint sitemap với `03-tech-dev` (`QC-MKT-03`) và `SWR=604800` trên OG (`QC-MKT-04`). |
| **TC-4. Dẫn chứng Thực tế 2026 (Evidence)** | 15 | ≥ 9,75 | **15** | Danh mục `[M1]–[M17]` chuẩn đầy đủ Tổ chức/Báo cáo/Năm/Tên miền/Ngày `29/11/2026`, tách rõ *Kiểm chứng* vs *Ước tính*; khớp 100% log `TRAINING-LOG.md` & `business-rules.ts`. |
| **TC-6. Tính Khả thi (Actionability)** | 10 | ≥ 6,5 | **9** | Lịch từng phút Ngày G khớp `docs/16` §8.3, lịch tuần W1–W6 & Tháng 1–6 đủ 34 tỉnh, 8 kịch bản sẵn thu âm, thư mời & checklist tiền xuất bản đầy đủ, đủ 3 bảng trong `bang-cham-cheo-mkt.md` (10/10 dòng cộng điểm chính xác); trừ 1đ cho đồng bộ trần MKT & tên endpoint sitemap. |
| **TỔNG PHẦN `qc-technical`** | **85** | — | **78 / 85** | **Đề xuất `@qc-lead`: KHÔNG ĐẠT VÒNG 1 (CHỈ CÒN 1 LỖI `Phải sửa` DUY NHẤT `QC-MKT-01`)** — **1 `Phải sửa`**, **3 `Nên sửa`**, **1 `Gợi ý`**, **0 `VETO`**. Chỉ cần đồng bộ gọn 2 dòng ở R2 sẽ đạt mức xuất sắc (`~82–83/85`). *(Tiêu chí `TC-5 Compliance /15` để `@qc-compliance` chấm.)* |

---

## 2. Kết Quả Kiểm Chứng Tự Động Bằng Script (CPU-Only, Read-Only)

### 2.1. Toàn vẹn Mã nguồn, 7 Tệp Founder & Cổng `VETO-08`
- **7 tệp uncommitted được bảo vệ của Founder**: **7/7 khớp SHA-256 tuyệt đối** với `rubric-cham-cheo.md` §5.1.
- **0 chỉnh sửa mã nguồn**, **0 lệnh GPU/Ollama**, **0 giao dịch tài chính**, **0 lần dùng `63 tỉnh` / `quận/huyện` / `bf16` / `UPDATE wallets`** trên toàn bộ 3 tệp `05-marketing-release/`.

### 2.2. Kiểm Chứng Mã Nguồn Web / Mobile / API (`SEO-01..08`, Share & 0-Migration)
- **`GET /feed?tab=trending` (`docs/06:L281`)**: **ĐÃ SẴN DÙNG 0-MIGRATION** — xác minh tại `apps/api/src/modules/feed/feed.controller.ts:L50-85` + `feed.service.ts:L364-403`: gọi `resolveOptionalAuthenticatedActor` (khách không cần đăng nhập, trả `Cache-Control: public, max-age=60`), trả đầy đủ `slug, title, hook_preview_content, province_code, province_name, ward_display_name, published_at`.
- **`GET /places/:provinceCode/stories` (`docs/06:L285`)**: **ĐÃ SẴN DÙNG 0-MIGRATION** — xác minh tại `apps/api/src/modules/stories/story-read.controller.ts:L103-121` + `story-read.service.ts:L371-487` + `apps/web/src/lib/public-api.ts:L667-780`: hoàn toàn công khai không cần login (`Cache-Control: public, max-age=60`), hỗ trợ `limit` tối đa `50` & `cursor`, trả đủ `slug, ward_code, ward_display_name, published_at (ISO), next_cursor`.
- **10/10 `file:line` Web & Mobile khớp 100%**: `sitemap.ts:L16-42`, `page.tsx:L57-146`, `layout.tsx:L4-8`, `tinh/[provinceSlug]/page.tsx:L59,L171`, `tinh/[provinceSlug]/[wardSlug]/page.tsx:L66`, `truyen/[slug]/page.tsx:L43-66,L84,L89-111,L270-284`, `opengraph-image.tsx:L51-166`, `.well-known/apple-app-site-association/route.ts:L24`, `ShareCardModal.tsx:L96-118,L206-215`, `ReferralInviteCard.tsx:L101`.
- **1 đường dẫn file API sai thư mục (`QC-MKT-02`)**: `ke-hoach:L8, L135` ghi `apps/api/src/db.tokens.ts:L125` (không tồn tại); đường dẫn thật là **`apps/api/src/common/db.tokens.ts:L125`**.

### 2.3. Kiểm Chứng Toán Học Phễu, Payback, Ngân Sách, TCO, Quỹ Giờ & Bảng Điểm
- **Phễu Đảo Ngược §2.2**:
  - Kênh 1 (`400×45% + 30k×2%×30% = 360`; `60k×2%×30% = 360` → `720`); Kênh 2 (`1M×0,35%×14% + 20k×1,5%×20% = 550`; `2M×0,35%×14% + 40k×1,5%×20% = 1.100` → `1.650`); Kênh 3 (`180×3 + 2k×12% = 780`; `400×3 + 10k×12% = 2.400` → `3.180`); Kênh 4 (`43.200×4%×4% = 69,12≈69` + `1.000×15%×8% = 12` = `81`; `90.000×4%×4,5% = 162` + `1.000×15%×12% = 18` = `180` → `261`).
  - $I_{\text{gốc}} = 1.771$ (T1–3) / $4.040$ (T4–6) / $5.811$ (6T); $I_{\text{viral}} = 1.771 \times \frac{0,12}{0,88} = 241,50 \to 241$ (T1–3) và $4.040 \times \frac{0,14}{0,86} = 657,67 \to 658$ (T4–6) → tổng $899$; Tổng cài = **`2.012` / `4.698` / `6.710`**, tỷ trọng `10,7% + 24,6% + 47,4% + 3,9% + 13,4% = 100,0%` — **KHỚP 100%**.
- **Payback §6.1**: `20.000 / 4% = 500.000 đ` → `500.000 / 491 = 1.018,3 tháng = 84,86 ≈ 84,9 năm`; `20.000 / 8% = 250.000 đ` → `250.000 / 491 = 509,2 tháng = 42,43 ≈ 42,4 năm` — **KHỚP 100%**.
- **Ngân sách §6.2 & CAC**: T1–3 cơ sở `330+120+1000+300+120+80 = 1.950k` (`650k/th`, `CAC = 969,2 ≈ 969 đ/cài`), trần `360+150+1200+350+150+290 = 2.500k`; T4–6 cơ sở `330+120+1000+240+110 = 1.800k`; tổng 6T cơ sở = **`3.750k`** (`CAC = 558,9 ≈ 559 đ/cài`, `1.741,8 ≈ 1.742 đ/MAU`) — **cơ sở khớp 100%, nhưng trần 6T `4.700k` lệch `+400k` so với `01-pmo` v2.1 PA-C `4.300k` (`QC-MKT-01`)**.
- **Bảng TCO §6.3**: Khớp **100%** từng dòng cơ sở và trần OpEx lõi với `01-pmo` v2.1 QC-PASS (`#103`) & `02-product` QC-PASS (`#95`) (`8,64tr`/`7,18tr` CapEx, T1 `45k`, T2 `458k`, 1k `482k`, 5k `568–810k`, 20k **`2.712k`/`3.106k`**, 12T PA-A **`19,68tr`** / PA-B **`16,77tr`**).
- **Quỹ giờ Solo Founder §5.2**: Mục 2a `55+25+20+15+105+35 = 255 phút = 4,25 giờ`; tổng cố định `3,50 + 4,25 + (2,50..3,50) + 2,00 + 1,00` = **`13,25–14,25 giờ/tuần ≤ 15h`** — **KHỚP 100%**.
- **Bảng điểm `bang-cham-cheo-mkt.md:L16-25`**: **10/10 dòng cộng điểm chính xác tuyệt đối** (`73, 74, 73, 76, 93, 94, 95, 94, 95, 96`).

### 2.4. Kiểm Đếm Tự Động 8/8 Kịch Bản Viral, ASO, 34 Tỉnh & Thông Số TTS (`TRAINING-LOG.md`)
- **8/8 Kịch bản Viral (`lich-trinh:L83-346`, công thức `workers/tts/src/evaluate_tts.py:L166`)**: **8/8 KHỚP TUYỆT ĐỐI 100%** (từng âm tiết, từng thẻ `[nghỉ]`, từng phần mười giây ở `145/150/155 wpm`, **0 chữ số thô**, **0 số La Mã**, **0 gạch ngang rời** trong toàn bộ câu thoại TTS):
  - `#1`: `41` từ · `1,8s` (4 thẻ) · `18,2s` (`150 wpm`) / `17,7s` (`155 wpm`) ✅
  - `#2`: `142` từ · `4,8s` (10 thẻ) · `61,6s` / `59,8s` ✅
  - `#3`: `133` từ · `5,0s` (10 thẻ) · `58,2s` / `56,5s` ✅
  - `#4`: `131` từ · `5,1s` (12 thẻ) · `57,5s` / `55,8s` ✅
  - `#5`: `137` từ · `4,3s` (9 thẻ) · `59,1s` / `57,3s` ✅
  - `#6`: `455` từ · `21,0s` (32 thẻ) · `209,3s` (`145 wpm`) / `203,0s` (`150 wpm`) / `197,1s` (`155 wpm`) ✅
  - `#7`: `148` từ · `4,2s` (8 thẻ) · `63,4s` / `61,5s` ✅
  - `#8`: `119` từ · `4,3s` (9 thẻ) · `51,9s` / `50,4s` ✅
- **Bảng ASO §3.2 (`ke-hoach:L150-155`)**: **6/6 KHỚP TUYỆT ĐỐI 100%** — iOS App Name `29/30`, iOS Subtitle `27/30`, iOS Keyword VN `99/100` (US cross-loc `71/100`), iOS Promotional Text `152/170`, Google Play Title `27/30`, Google Play Short Desc `79/80`.
- **34 Tỉnh/Thành trong lịch Tháng 1–4 (`lich-trinh:L63-66`)**: **34/34 KHỚP TUYỆT ĐỐI 100%** với `packages/shared/src/provinces.ts` (0 tỉnh thiếu).
- **Hằng số `business-rules.ts` & Thông số TTS `workers/tts/TRAINING-LOG.md`**: **100% KHỚP** (`nam_r2_all_r32`: `221,4 wpm`, `pause_ratio = 0,154` → nhả chữ `261,7 wpm`, `atempo=0.90` → `199,3 wpm`, `WER 10,68%`, `CER 4,16%`, `cos 0,9359`, `RTF 0,258`, `0` clip; `nam_r4_ultra_gold`: `RTF 0,226`, outro `WER 6,17% / CER 1,45%`).

---

## 3. Bảng Phát Hiện Phản Biện Chi Tiết (6 Cột Chuẩn `rubric-cham-cheo.md`)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Hành động khắc phục |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`QC-MKT-01`** | `ke-hoach-marketing-va-release.md:L4, L29, L256-257` | **`Phải sửa`** | **`TC-2`**, Đối khớp liên khối (`rubric` §3 & §5.2) | **Mâu thuẫn `+400.000 đ` ở Trần ngân sách Marketing 6 tháng so với `01-pmo` v2.1 đã đạt QC PASS (`#103`)**:<br>• `ke-hoach:L29, L256-257` đặt trần Tháng 1–3 = `2.500.000 đ` (đã tách từng dòng) + trần Tháng 4–6 = **`2.200.000 đ`** *(chưa tách hạng mục — trong khi mức cơ sở `1.800.000 đ` đã gồm `110k` dự phòng)* → tổng trần MKT 6T = **`4.700.000 đ` (`4,70tr`)**.<br>• Trong khi đó `01-pmo` v2.1 QC-PASS (`master-plan-va-toi-uu-chi-phi.md:L19, L23, L26, L88, L164`) khóa cứng trần MKT 6T = **`4,30 triệu đ`** (`2,50tr` Đợt 1 + `1,80tr` Đợt 2), cho tổng kịch bản trần **PA-C = `21,43 + 4,30 = 25,73 triệu đ`**.<br>• `ke-hoach:L4` khẳng định đối khớp 100% `01-pmo` v2.1 `#103`, nhưng trần `4,70tr` đẩy PA-C lên `26,13tr` (lệch `+400k` không giải trình). | Khóa trần dự phòng Tháng 4–6 ở **`1.800.000 đ`** (hợp lý vì Đợt 2 là ngân sách có cổng điều kiện sử dụng đúng đơn giá đã kiểm chứng ở Đợt 1 và đã có sẵn `110k` dự phòng trong `1.800k`), đưa **Tổng trần MKT 6 tháng đầu = `4.300.000 đ` (`2.500k + 1.800k`)** khớp tuyệt đối 100% với `01-pmo` v2.1 PA-C (`25,73tr`) tại `ke-hoach:L29, L256-257`. |
| **`QC-MKT-02`** | `ke-hoach-marketing-va-release.md:L8, L135` | **`Nên sửa`** | **`TC-3`** (Độ chính xác trích dẫn mã nguồn) | Đường dẫn `apps/api/src/db.tokens.ts:L125` **không tồn tại** trong repository. Tệp thật là **`apps/api/src/common/db.tokens.ts:L125`** (dòng 125 đúng là ghi chú `resolveOptionalAuthenticatedActor` cho `/feed`). | Sửa cả 2 vị trí (`L8`, `L135`) thành `apps/api/src/common/db.tokens.ts:L125`. |
| **`QC-MKT-03`** | `ke-hoach-marketing-va-release.md:L134, L291`; `bang-cham-cheo-mkt.md:L81, L86` | **`Nên sửa`** | **`TC-3`, `TC-6`** (Đồng bộ hợp đồng API với `03-tech-dev`) | Lệch tên endpoint & phân kỳ sitemap chuyên dụng giữa 2 khối: `05-mkt` đặt tên **`GET /places/sitemap-index`** (xếp **Phase 1A.1**, trước G dùng sẵn `GET /places/:provinceCode/stories`), trong khi `03-tech-dev` (`kien-truc-he-thong-va-luong-du-lieu.md:L338, L346`) đặt tên **`GET /api/v1/places/sitemap-slugs`** (xếp trước G). Cần chốt duy nhất 1 tên & phân kỳ trước khi cập nhật `docs/06` §5 (`VETO-01`). | Thống nhất 1 tên endpoint duy nhất với `03-tech-dev` (khuyến nghị giữ phân kỳ 0-migration của `05-mkt`: trước G dùng `GET /places/:provinceCode/stories`, sang Phase 1A.1 mở `GET /api/v1/places/sitemap-index` hoặc `sitemap-slugs` đồng nhất trên cả 2 báo cáo trước khi ghi `docs/06`). |
| **`QC-MKT-04`** | `ke-hoach-marketing-va-release.md:L140` (`SEO-06`) | **`Nên sửa`** | **`TC-3`** (Đồng bộ Cache OG & SLA gỡ bài `NĐ 147`) | `SEO-06` đặt `Cache-Control: public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800` (24 giờ + SWR 7 ngày) cho `opengraph-image.tsx`, lệch với `03-tech-dev` (`kien-truc:L327`: `export const revalidate = 3600` kết hợp `POST /api/revalidate` xóa cache ngay khi gỡ/tạm ẩn truyện theo SLA 24h `NĐ 147`). Header `max-age=86400` + `SWR=604800` khiến proxy/trình duyệt có thể giữ ảnh OG của truyện đã gỡ tới 1–7 ngày. | Đồng bộ với `03-tech-dev`: dùng `export const revalidate = 3600` + `Cache-Control: public, max-age=3600, s-maxage=3600, stale-while-revalidate=3600` (vẫn giảm >99% tải Resvg WASM nhưng an toàn SLA gỡ bài). |
| **`QC-MKT-05`** | `ke-hoach:L7, L133`; `lich-trinh:L233`; `bang-cham-cheo-mkt:L29` | **`Gợi ý`** | **`TC-3`, `TC-6`** (Hoàn thiện chi tiết biên tập & kỹ thuật) | 3 điểm nhỏ:<br>1. `ke-hoach:L7` ghi `22` mã còn `bang-cham-cheo-mkt.md:L29` ghi `23` mã (thực tế có **22 dòng / 23 mã** do dòng `L48` gộp `CRIT-SYNC-01 & CONT-C-01`).<br>2. `SEO-01a` (`ke-hoach:L133`) nên ghi rõ xóa `export const dynamic = "force-dynamic"` ở `apps/web/src/app/sitemap.ts:L5` khi đặt `revalidate = 3600` (vì `force-dynamic` ghi đè `revalidate`).<br>3. Kịch bản #5 (`lich-trinh:L233`) có tên riêng tiếng Pháp `"Gustave Eiffel"` trong dòng thoại TTS — kiểm âm `sea-g2p` khi chạy lô tối CN (phiên âm nếu G2P đọc lỗi). | Chuẩn hóa ghi `"22 dòng (23 mã)"`; thêm chú thích bỏ `force-dynamic` ở `sitemap.ts:L5`; ghi chú kiểm tra phát âm `"Gustave Eiffel"` trước khi master audio #5. |

---

## 4. Tóm Tắt Bàn Giao Cho `@qc-lead`

- **Khối `05-marketing-release` đạt chất lượng kỹ thuật & định lượng rất cao**: toàn bộ phép tính Phễu Đảo Ngược, Payback (`42,4–84,9 năm`), Quỹ giờ Founder (`13,25–14,25h/tuần`), Bảng TCO cơ sở (`19,68tr` PA-A / `16,77tr` PA-B / 20k MAU `2.712k–3.106k`), **8/8 kịch bản viral**, **6/6 độ dài ASO**, **34/34 tỉnh/thành**, thông số `TRAINING-LOG.md` và **10/10 `file:line` Web/Mobile** đều chính xác 100%; `GET /feed?tab=trending` & `GET /places/:provinceCode/stories` đã xác minh sẵn dùng 0-migration; 7/7 SHA-256 tệp Founder nguyên vẹn; **0 VETO**.
- **Chỉ vướng đúng 1 lỗi `Phải sửa` duy nhất (`QC-MKT-01`: đồng bộ trần MKT 6 tháng `4,70tr` → `4,30tr` khớp `01-pmo` v2.1 PA-C)** cùng 3 `Nên sửa` rất nhỏ (`QC-MKT-02..04`). Sau 1 vòng sửa nhanh R2, khối `05-marketing-release` đủ điều kiện đạt **QC PASS xuất sắc (`~82–83/85` phần `qc-technical`)**.
