# BIÊN BẢN KIỂM TOÁN ĐỘC LẬP VÒNG 1 — KHỐI `05-marketing-release` (Marketing, Growth & Release)

- **Đơn vị thẩm định**: `qc-lead` (tổng hợp & đối chứng trực tiếp từ 2 báo cáo kiểm toán đối kháng độc lập: `compliance-mkt.md` [`#115`, `qc-compliance`] và `technical-mkt.md` [`#113`, `qc-technical`], có xác minh sống `NĐ 174/2026/NĐ-CP` và `docs/13-ke-hoach-ra-mat-va-chi-so.md:L75,L80`)
- **Đối tượng kiểm toán** (3 tệp nộp tại `#108`, thư mục `docs/chien-luoc-24h/05-marketing-release/`):
  1. `ke-hoach-marketing-va-release.md` (v2.0, 315 dòng)
  2. `lich-trinh-va-kich-ban-viral.md` (v2.0, 397 dòng)
  3. `bang-cham-cheo-mkt.md` (v2.0, 89 dòng)
- **Thời điểm lập biên bản**: 2026-11-29 23:32 (+07:00)
- **Kết quả Vòng 1**: **`91 / 100` — CHƯA CẤP DẤU ĐẠT (CHẶN DO CÒN ĐÚNG 1 LỖI `Phải sửa` `QC-MKT-01`)**
  - **Cổng Loại Trực Tiếp (`VETO-01..VETO-10`)**: **10 / 10 PASS (`0 VETO` — Khối đầu tiên trong toàn swarm đạt sạch 0 VETO ngay từ Vòng 1!)**
  - **Tổng hợp phát hiện**: **1 `Phải sửa` (Must Fix — chặn theo §3 Rubric: bắt buộc `0` lỗi `Phải sửa`)** · **6 `Nên sửa` (Should Fix)** · **3 `Gợi ý` (Suggestion)**
  - **Toàn vẹn mã nguồn & tệp bảo vệ (`VETO-08`)**: **7/7 tệp protected của Founder khớp SHA-256 100%** · 0 sửa mã nguồn · 0 giao dịch tài chính/Paid Ads · 0 chạm GPU/Ollama.

---

## 1. Bảng Chấm Điểm Tổng Hợp (Thang 100 — `rubric-cham-cheo.md`)

| Tiêu chí | Trọng số | Điểm Vòng 1 | Tỷ lệ | Ngưỡng ≥ 65% | Nhận xét tổng hợp QC |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **1. Giá trị Kinh doanh** | 20 | **19** | 95,0% | Đạt | Phễu Đảo Ngược trung thực (tách New/Returning MAU, CTR `0,35%`, QR `4%`), chứng minh toán học khóa `0đ` Paid Reader UA (`42,4–84,9 năm`), van 3 sóng bảo vệ Chế độ Bóng & quỹ giờ Founder `13,25–14,25h/tuần ≤ 15h`. |
| **2. Hiệu quả Chi phí / Toán TCO** | 20 | **17** | 85,0% | Đạt | Ngân sách cơ sở siêu gọn `3,75tr`/6T (`CAC 559đ/cài`), 0đ công cụ/Paid UA, khớp 100% PA-A (`19,68tr`), PA-B (`16,77tr`), 20k MAU (`2.712k/3.106k`). **Trừ 3đ** do trần MKT 6T ghi `4,70tr` (`2,50 + 2,20tr`) lệch **`+400k`** với `01-pmo` v2.1 QC-PASS PA-C (`4,30tr`) (`QC-MKT-01`). |
| **3. Độ chặt chẽ Kỹ thuật** | 20 | **18** | 90,0% | Đạt | **8/8 kịch bản viral khớp 100%** (âm tiết, `[nghỉ]`, `145/150/155 wpm`, `digits=[]`), **6/6 ký tự ASO khớp 100%**, **34/34 tỉnh khớp 100%**, **10/10 `file:line` Web/Mobile khớp**, `GET /feed?tab=trending` & `GET /places/:provinceCode/stories` xác minh sẵn dùng 0-migration; trừ 2đ cho `QC-MKT-02..04`. |
| **4. Dẫn chứng Thực tế 2026** | 15 | **15** | 100,0% | Đạt | Danh mục `[M1]–[M17]` chuẩn đầy đủ Tổ chức/Báo cáo/Năm/Tên miền/Ngày `29/11/2026`, `Luật 75/2025/QH15` & `NĐ 174/2026/NĐ-CP` đã xác minh là văn bản pháp luật VN có thật; khớp 100% `TRAINING-LOG.md`. |
| **5. Tuân thủ 12 Quy tắc & Pháp lý** | 15 | **13** | 86,7% | Đạt | **10/10 cổng `VETO-01..10` PASS sạch ngay Vòng 1!** (34/34 tỉnh, 5/5 NQ phường mới 2025, 0 từ khóa cấm, 0% L4, 0đ 1A/0 SDK, 100% `business-rules.ts`, bản quyền TTS sạch). Trừ 2đ cho 3 mục `Nên sửa` tuân thủ phụ trợ (`QC-MKT-C01..C03`). |
| **6. Tính Khả thi & Triển khai** | 10 | **9** | 90,0% | Đạt | Lịch từng phút Ngày G khớp `docs/16` §8.3, lịch W1–W6 & Tháng 1–6 phủ đủ 34 tỉnh, 8 kịch bản sẵn thu âm, `bang-cham-cheo-mkt.md` 10/10 hàng cộng đúng 100%; trừ 1đ cho đồng bộ trần MKT & tên endpoint sitemap. |
| **TỔNG ĐIỂM VÒNG 1** | **100** | **91** | **91,0%** | **CHỜ R2** | **Đạt điểm tổng >85 & 0 VETO ngay Vòng 1 — chỉ còn đúng 1 lỗi `Phải sửa` (`QC-MKT-01`) để khóa đồng bộ 100% với `01-pmo` v2.1.** Đóng gọn cùng 6 `Nên sửa` ở R2 sẽ đạt **`97–98/100` PASS XUẤT SẮC**. |

---

## 2. Xác Minh 10 Cổng Loại Trực Tiếp (`VETO-01..VETO-10`)

| Cổng | Trạng thái | Ghi chú kiểm chứng độc lập |
| :--- | :---: | :--- |
| **VETO-01** (Tài liệu trước, code sau) | **PASS** | Tách rõ Đợt A (0-migration) vs Đợt B (`GET /places/sitemap-index`), bảng §7.2 liệt kê `docs/04, 06, 07, 10, 13, 15, 16, CHECKLIST-TON-DONG.md` *(bổ sung vài mục phụ trợ tại `QC-MKT-C02`)*. |
| **VETO-02** (Cấm lộ bảng nhạy cảm & PII) | **PASS** | 0 rò rỉ tọa độ gốc/`story_bodies`/SĐT; `expectNoLeak` bắt buộc cho endpoint sitemap; 8 kịch bản, 6 ảnh Store (`app_reviewer`), QR & Checklist khóa sạch `P1/P2`. |
| **VETO-03** (`wallet_apply` & hằng số PRD) | **PASS** | 100% hằng số khớp `packages/shared/src/business-rules.ts`; mọi biến động Đốm Lửa qua `wallet_apply`. |
| **VETO-04** (Không lưu lịch sử GPS · Luật 91/2025) | **PASS** | Giữ 1 dòng `user_last_checkins`, Hộ chiếu 34 tỉnh riêng tư, `Khoản 3 Điều 27 NĐ 147/2024`, 0 khóa OTP trên Share Card/đọc truyện *(bổ sung lớp tuân thủ GĐ 0 `TD-26`/CTIA/đồng ý tại `QC-MKT-C01`)*. |
| **VETO-05** (Phase 1A 0đ · 0 SDK) | **PASS** | Phase 1A khóa cứng `0 đ` doanh thu, `0 đ` Paid UA, 0 SDK thanh toán/QC/attribution ngoài, 0 hứa Xu Vàng/VIP/Ngọc Kể/thu nhập; TTS chỉ hậu kỳ marketing ngoài app `0 đ`. |
| **VETO-06** (34 tỉnh · Hoàng Sa & Trường Sa) | **PASS** | **34/34 tỉnh** khớp `provinces.ts`, **5/5 NQ phường mới 2025**, `0` từ khóa cấm (`63 tỉnh`/`quận`/`huyện`/`Paracel`/`Spratly`), Hoàng Sa (`48`) & Trường Sa (`56`) zoom 4–16. |
| **VETO-07** (EXIF qua API · Endpoint · Test) | **PASS** | Ảnh qua API xóa EXIF; `GET /feed?tab=trending` & `GET /places/:provinceCode/stories` xác minh sẵn dùng 0-migration; 0 sửa code. |
| **VETO-08** (7 tệp Founder · 0 thanh toán · 0 GPU) | **PASS** | **7/7 SHA-256 khớp tuyệt đối**; chỉ ghi 3 tệp trong `05-marketing-release/`; 0 giao dịch tài chính; 0 chạm GPU. |
| **VETO-09** (Toàn vẹn AI/ML & License) | **PASS** | Bảo vệ Chế độ Bóng (`TD-24`) bằng van 3 sóng; 100% TTS thương mại sạch (`Apache-2.0`/`CC-BY-4.0`/`MIT`, bác `OmniVoice`/`Vi-SparkTTS`). |
| **VETO-10** (Pháp nhân · Thuế 2026 · L4) | **PASS** | Công ty TNHH MTV, 0đ môn bài (`NQ 198/2025`), TNCN 10% `≥5tr/lần` (`Luật 109/2025`), `0%` mê tín trục lợi `L4`; xác minh sống `Luật 75/2025` & `NĐ 174/2026`. |

---

## 3. Danh Sách Phát Hiện Kiểm Toán Chi Tiết (Chuẩn 6 Cột)

### A. Mức 1 — `Phải sửa` (Must Fix — Duy nhất 1 mã, bắt buộc đóng để cấp dấu PASS)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Hành động khắc phục bắt buộc |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`QC-MKT-01`** | `ke-hoach-marketing-va-release.md:L4, L29, L256-257` | **Phải sửa** | **`TC-2`**, Đối khớp liên khối (`01-pmo` v2.1 QC-PASS `#103`) | **Mâu thuẫn `+400.000 đ` ở Trần ngân sách Marketing 6 tháng so với `01-pmo` v2.1 QC-PASS**: `ke-hoach:L29, L256-257` đặt trần T1–3 `2,50tr` + trần T4–6 **`2,20tr`** *(chưa tách hạng mục, trong khi cơ sở `1,80tr` đã có `110k` dự phòng)* = **`4,70tr`**, lệch `+400k` so với trần MKT 6T đã chốt trong `01-pmo` v2.1 PA-C (`#103`: **`4,30tr` = `2,50tr` Đợt 1 + `1,80tr` Đợt 2**, tổng PA-C `25,73tr`). | Khóa trần dự phòng Tháng 4–6 ở **`1.800.000 đ`** (vì Đợt 2 có cổng điều kiện chạy trên đơn giá đã kiểm chứng ở Đợt 1 và đã kèm `110k` dự phòng), chốt **Tổng trần MKT 6 tháng = `4.300.000 đ`** khớp 100% `01-pmo` v2.1 PA-C (`25,73tr`) tại `ke-hoach:L29, L256-257`. |

### B. Mức 2 — `Nên sửa` (Should Fix — Xử lý gọn trong cùng đợt R2 để đạt `97–98/100`)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Hành động khắc phục khuyến nghị |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`QC-MKT-C01`** | `ke-hoach:L181, L213-214, L279`<br>`lich-trinh:L45, L54, L253, L322, L355` | **Nên sửa** | `TC-5`, Luật `91/2025`, `NĐ 356/2025`, `docs/09a:L121, L134`, Đ32 BLDS 2015 | Thu dữ liệu thật ngay từ W1 (Waitlist `ngheke.vn` trên CF Pages + `Resend Free` + biểu mẫu ngoài + *"Hỏi Ông Bà Một Chuyện"* + clip barter CTV) nhưng thiếu 4 lớp bảo vệ: (1) bỏ sót `TD-26` (`docs/09a:L134` nêu tên đơn vị biểu mẫu ngoài); (2) chưa đồng bộ **`Resend`, `Zoho Mail`, Cloudflare Pages, `TD-26`** vào CTIA khớp `01-pmo` v2.1; (3) thiếu ô tích tay tự nguyện (không tích sẵn) xác nhận `≥ 16` tuổi, đồng ý của ông bà/người thân đang sống & cấp phép không độc quyền có ghi công để chuyển thể sang AI Podcast/video; (4) `L214` xếp nộp DPIA+CTIA vào `W8–W9` (nếu chuyển DLCN từ W1 thì W9 là ngày thứ 63 `> 60 ngày`). | Bổ sung quy chuẩn biểu mẫu GĐ 0 (`TD-26`) & thỏa thuận clip CTV vào `ke-hoach` §7.1 và `lich-trinh` §4.2; đồng bộ đủ `Resend`/`Zoho Mail`/CF Pages/`TD-26` vào CTIA; siết mốc nộp A05 sớm nhất **`W6–W8`** (`≤ 56 ngày` kể từ W1, khớp `01-pmo:L72`). |
| **`QC-MKT-C02`** | `ke-hoach:L14, L72, L139, L142, L214, L226, L284-293` | **Nên sửa** | `TC-5`, `VETO-01` phụ trợ, `docs/13` §6, `docs/16:L426, L522`, `analytics.ts` | (1) Sự kiện `otp_requested` (`L72, L214, L226`) **chưa có** trong `packages/shared/src/schemas/analytics.ts:L7-28` (`ALLOWED_ANALYTICS_EVENTS`) & `docs/13` §6; (2) `TD-MKT-04b` (`Play Install Referrer`, `L292`) thiếu **`docs/phap-ly/chinh-sach-quyen-rieng-tu.md`** (bắt buộc khớp Data Safety theo `docs/16:L426, L522`); (3) §7.2 thiếu liệt kê **`docs/07:L58`** (Hộ chiếu riêng tư), **`docs/15` (`S6-02`)** cho `/moi/[code]` & `ReferralInviteCard`, và **`docs/09`/`09a`** (VSIC `QĐ 36/2025`, `TD-26`, CTIA, `75/2025`, `174/2026`). | Làm rõ `otp_requested → phone_verified` đọc từ log eSMS/server (0 đổi enum trước G) hoặc đăng ký vào `docs/13` §6 + `analytics.ts` (đồng bộ `share_card_created` từ `04-data`); bổ sung `chinh-sach-quyen-rieng-tu.md`, `docs/15 (S6-02)`, `docs/07:L58`, `docs/09`/`09a` vào §7.2. |
| **`QC-MKT-C03`** | `ke-hoach:L46, L180, L213, L276, L278-279, L312`<br>`bang-cham-cheo-mkt:L41, L71, L89` | **Nên sửa** | `TC-5`, `QĐ 36/2025`, `NĐ 174/2026`, `NĐ 18/2020`, `Luật 75/2025` | (1) `L213` & `bang-cham-cheo:L89` ghi `(6312/6311)` mà chưa bổ sung lưu ý ánh xạ mã ngành VSIC 2025 **`QĐ 36/2025/QĐ-TTg`** (`15/11/2025`); (2) Điều 95 `NĐ 174/2026/NĐ-CP`: phân rõ khung `20–30tr` (K1, gồm điểm k K1 & bản đồ sai chủ quyền) / `30–50tr` (K2) / `50–70tr` là mức phạt **tổ chức**, còn **cá nhân = 1/2** (K3 Đ4), đồng thời bổ sung **`NĐ 18/2020/NĐ-CP` (`60–80tr` tổ chức / `30–40tr` cá nhân)** cho bản đồ chủ quyền; (3) bổ sung **`điểm đ khoản 2 Điều 23`** vào dẫn chiếu `Luật 75/2025/QH15` khớp `02-product` v2.1. | Cập nhật 3 chuẩn xác pháp lý trên tại `ke-hoach:L46, L180, L213, L276, L278, L312` và `bang-cham-cheo-mkt:L89`. |
| **`QC-MKT-02`** | `ke-hoach:L8, L135` | **Nên sửa** | `TC-3` (Độ chính xác đường dẫn codebase) | Tệp `apps/api/src/db.tokens.ts:L125` không tồn tại — đường dẫn thật là **`apps/api/src/common/db.tokens.ts:L125`**. | Sửa cả 2 chỗ (`L8`, `L135`) thành `apps/api/src/common/db.tokens.ts:L125`. |
| **`QC-MKT-03`** | `ke-hoach:L134, L291`; `bang-cham-cheo-mkt:L81, L86` | **Nên sửa** | `TC-3`, `TC-6` (Đồng bộ tên endpoint sitemap với `03-tech-dev`) | `05-mkt` đặt tên **`GET /places/sitemap-index`** (Phase 1A.1), còn `03-tech-dev` (`kien-truc:L338, L346`) đặt tên **`GET /api/v1/places/sitemap-slugs`** (1A). Cần thống nhất 1 tên endpoint (khuyến nghị giữ phân kỳ 0-migration của `05-mkt`: trước G dùng sẵn `GET /places/:provinceCode/stories`, sang Phase 1A.1 mở **`GET /api/v1/places/sitemap-index`** hoặc ghi chú ánh xạ rõ với `03-tech` trước khi ghi `docs/06` §5.3). | Thống nhất tên endpoint & ghi chú đồng bộ phân kỳ 0-migration với `03-tech-dev` tại `L134, L291` và `bang-cham-cheo-mkt:L81, L86`. |
| **`QC-MKT-04`** | `ke-hoach:L140` (`SEO-06`) | **Nên sửa** | `TC-3` (Cache OG & SLA gỡ bài `NĐ 147`) | `Cache-Control: public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800` giữ ảnh OG tới 1–7 ngày — quá dài so với SLA gỡ bài 24h `NĐ 147` và lệch `03-tech-dev` (`kien-truc:L327`: `revalidate = 3600` + `POST /api/revalidate`). | Đồng bộ sang `export const revalidate = 3600` + `Cache-Control: public, max-age=3600, s-maxage=3600, stale-while-revalidate=3600` (vẫn cắt >99% tải Resvg WASM mà an toàn SLA gỡ bài). |

### C. Mức 3 — `Gợi ý` (Suggestion — Không chặn nghiệm thu)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Gợi ý |
| :--- | :--- | :---: | :---: | :--- |
| **`QC-MKT-C04`** | `lich-trinh:L26-27, L252, L286, L321, L396`; `ke-hoach:L181` | **Gợi ý** | `TC-5`, `CC-BY-4.0` §3(a)(1), `MIT`, Wikimedia `CC-BY` | Bổ sung URL nguồn (`https://huggingface.co/datasets/tranhieudao/vietnamese-tts`) & URL giấy phép (`https://creativecommons.org/licenses/by/4.0/`) vào mẫu ghi công chuẩn `lich-trinh:L26-27`, và thêm kiểm tra ghi công `MIT` / `Wikimedia CC-BY` vào bảng Pre-Publish Gate (`L396`). |
| **`QC-MKT-C05`** | `lich-trinh:L310, L381` | **Gợi ý** | `TC-5, TC-6` | (1) `L310`: đổi *"ra Đặc khu Hoàng Sa cắm mốc"* → *"ra quần đảo Hoàng Sa cắm mốc"* cho chuẩn niên đại triều Nguyễn (đúng 5 âm tiết bằng nhau nên giữ nguyên 100% thời lượng `148` từ / `63,4s`!); vẫn giữ *"Đặc khu Hoàng Sa"* cho đơn vị hành chính 2025 ở `L308`. (2) `L381`: ghi *"Sóng 1–2 (30 suất giới hạn đầu tiên)"* khớp §4.2. |
| **`QC-MKT-05`** | `ke-hoach:L7, L133`; `lich-trinh:L233`; `bang-cham-cheo-mkt:L29` | **Gợi ý** | `TC-3`, `TC-6` | (1) Chuẩn hóa ghi `"22 dòng (23 mã)"`; (2) ghi rõ xóa `export const dynamic = "force-dynamic"` ở `apps/web/src/app/sitemap.ts:L5` khi đặt `revalidate = 3600`; (3) ghi chú kiểm âm `sea-g2p` cho tên riêng `"Gustave Eiffel"` trong Kịch bản #5 (`L233`) trước khi master. |

---

## 4. Điểm Cộng Nổi Bật Đã Được Kiểm Chứng Tự Động Bằng Script

- **Khối đầu tiên đạt sạch `0/10 VETO` ngay từ Vòng 1** (`10/10` cổng VETO PASS, `34/34` tỉnh khớp `provinces.ts`, `5/5` NQ phường/đặc khu 2025 đúng, `0` từ khóa cấm, `0%` mê tín `L4`, `0đ` 1A/Paid UA, `7/7` SHA-256 tệp Founder nguyên vẹn).
- **100% kiểm đếm định lượng khớp chính xác tuyệt đối**: Phễu Đảo Ngược (`2.012 / 4.698 / 6.710`), Payback (`42,4–84,9 năm`), Quỹ giờ Founder (`13,25–14,25h/tuần`), **8/8 kịch bản viral** (từng âm tiết, từng `[nghỉ]`, `145/150/155 wpm`, `0` chữ số thô), **6/6 ký tự ASO**, **10/10 `file:line` Web/Mobile**, xác minh thực tế `GET /feed?tab=trending` & `GET /places/:provinceCode/stories` sẵn dùng 0-migration.

---

## 5. Yêu Cầu Cho Vòng 2 (Nhanh & Gọn)

Đề nghị `@mkt-lead`:
1. **Bắt buộc đóng `QC-MKT-01`** (khóa trần T4–6 = `1,80tr` → tổng trần MKT 6 tháng = **`4,30tr`** khớp 100% `01-pmo` v2.1 PA-C `25,73tr`).
2. **Xử lý gọn 6 `Nên sửa`** (`QC-MKT-C01..C03`, `QC-MKT-02..04`) và 3 `Gợi ý` (`QC-MKT-C04..C05`, `QC-MKT-05`).
3. Báo lại `@qc-lead` kèm phản hồi từng mã để thẩm định Vòng 2 — chỉ cần vá gọn các mục trên là đạt ngay **`97–98/100` QC PASS XUẤT SẮC**!
